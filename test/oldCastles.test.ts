import { describe, expect, it } from 'vitest';
import { createFloorPlan } from '../src/floorplan/createFloorPlan';
import type { FloorPlan } from '../src/floorplan/floorPlan';

/** A short fingerprint of everything laid out: rooms, ways through, stairs, routes, solid cells, gate and crown. */
async function fingerprint(plan: FloorPlan): Promise<string> {
  const all = JSON.stringify([
    plan.rooms, plan.openings.map(({ floor, kind, between }) => [floor, kind, between]), plan.stairs, plan.routes,
    plan.floors.map(({ solid }) => solid.slice().sort()), plan.gate.cell, plan.crown.cell,
  ]);
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(all)));
  return [...bytes.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

describe('a recipe from before there were kinds of symmetry and wall shapes', () => {
  // Recorded from the generator as it was then (commit b9c914c, PR #19). A change here changes everybody's castles.
  it.each([
    [4, 3, 4, 'none', 1, 'cc2c577f1d68ac1a'],
    [4, 3, 4, 'none', 2, '2bfe909d42232a5f'],
    [4, 3, 4, 'mirror', 1, 'cc4b9a2b97089480'],
    [2, 1, 0, 'none', 5, '2f5b681b9183cd09'],
    [2, 8, 6, 'mirror', 5, 'd98a6ead19c7b26a'],
    [3, 2, 9, 'none', 7, '9ca80ac6972dbc74'],
    [5, 4, 12, 'mirror', 8, 'ad140e3e569cb7df'],
    [6, 5, 3, 'none', 9, '0185eacbd9cd0b95'],
    [7, 7, 10, 'mirror', 3, '060cf499652cb641'],
    [12, 4, 24, 'none', 4, '7daa64cb2660c533'],
  ] as const)('still gives the same castle: %i floors, %i paths, %i rooms, symmetry %s, seed %i', async (floors, pathsToTopRoom, otherDestinationRooms, symmetry, seed, expected) => {
    expect(await fingerprint(createFloorPlan({ floors, pathsToTopRoom, otherDestinationRooms, symmetry }, seed))).toBe(expected);
  });
});
