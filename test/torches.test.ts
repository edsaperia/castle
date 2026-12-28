// Every torch of the campaign's castles hangs clear: nothing over its flame, and no step close under it.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

/** Goosemere's had torches in its spiral stairs all but on the steps. */
const SEEDS: Readonly<Record<string, readonly number[]>> = { goosemere: [2, 5, 8, 9] };

describe.each(CASTLES.flatMap(({ id, recipe }) => (SEEDS[id] ?? [1, 2, 3]).map((seed) => ({ id, recipe, seed }))))('the torches of $id, seed $seed', ({ recipe, seed }) => {
  let plan: FloorPlan;
  let dressed: DressedCastle;
  let level: Level;
  beforeAll(() => { plan = planFor(settle(recipe, seed), seed, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });

  it('have air over and under their flames', () => {
    const torches = dressed.lamps.filter(({ kind, room }) => kind === 'Wall torch' && room);
    expect(torches.length).toBeGreaterThan(5);
    const close = torches.flatMap(({ room, light: [x, y, z] }) => [[1, 0.05], [-1, 0.25]].flatMap(([up, far]) => {
      const met = level.cast!(x, z, -y, 0, up, 0, far);
      return met ? [`${room}, ${up > 0 ? 'over' : 'under'} it at ${met.distance.toFixed(2)}`] : [];
    }));
    expect(close).toEqual([]);
  });
});
