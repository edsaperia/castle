import { describe, expect, it } from 'vitest';
import type { RecipeRequest } from '../src/recipe/recipe';
import { standInHooks } from './helpers/castleInHooks';
import { innerCorners, isHeldUp, looker, lookRound, walkEveryRoute, type Standing } from './helpers/grandChecks';

/** Whether the player, 0.125 round, is met by anything from one step up to the top of the head. */
const isBlocked = ({ level }: Standing, [x, y]: readonly [number, number], floor: number, reach = 0.125) =>
  level.nearest(x, -y, (floor - 1) * 2 + 0.2, (floor - 1) * 2 + 0.875, reach) !== undefined;

const CASES: [string, RecipeRequest, number][] = [
  ['everything grand but magic', { greatArches: 2, stairwells: 1, greatTowers: 2, roomSizes: 'large', descents: 1 }, 50],
  ['grand rooms and arches', { greatArches: 2, roomSizes: 'grand' }, 3],
];

describe.each(CASES)('a castle with %s', (_, request, seed) => {
  let castle: Standing;
  standInHooks(request, seed, (made) => { castle = made; });

  it('is walked along every route to the top room', () => walkEveryRoute(castle));
  it('has no holes, and draws all that can be seen', () => lookRound(castle));

  it('carries its great arches on the plan’s piers, with nothing else standing under them', () => {
    const arches = castle.plan.arches.filter(({ over }) => over !== 'hall');
    expect(arches).toHaveLength(2);
    if (seed === 3) expect(arches.map(({ piers }) => piers.length)).toEqual([2, 2]);
    const see = looker(castle);
    let free = 0;
    for (const { cells, piers, floor } of arches) {
      for (const { at, from } of piers) {
        expect(isBlocked(castle, at, from, 0.35)).toBe(true);
        expect(isHeldUp(castle, see, at, (floor - 2) * 2 + 0.05)).toBe(true);
      }
      for (const [x, y] of innerCorners(castle, cells)) {
        if (piers.some(({ at }) => Math.hypot(at[0] - x, at[1] - y) < 0.1)) continue;
        expect(isHeldUp(castle, see, [x, y], (floor - 2) * 2 + 0.05)).toBe(false);
        free++;
      }
      for (const id of cells) {
        const [x, y] = castle.dressed.storeys.cells.get(id)!.centre;
        const up = see([x + 0.02, y + 0.01, (floor - 1) * 2 - 1.3], [0, 0, 1])!;
        // The vault closes off the rooms over it.
        expect(up.owner).toBe('outside');
        expect(up.z).toBeLessThan((floor - 1) * 2 - 0.2);
      }
    }
    expect(free).toBeGreaterThan(0);
  });

  it('has halls three floors high and more, open from wall to wall but for the plan’s piers', () => {
    const halls = castle.plan.rooms.filter(({ kind, floorsHigh }) => kind === 'greatHall' && floorsHigh > 2);
    expect(halls.length).toBeGreaterThan(0);
    const see = looker(castle);
    for (const hall of halls) {
      const piers = castle.plan.arches.filter(({ over, cells }) => over === 'hall' && cells.some((id) => hall.cells.includes(id))).flatMap((arch) => arch.piers);
      let [clear, standing] = [0, 0];
      for (const at of innerCorners(castle, hall.cells)) {
        // The columns of other halls are 0.125 thick, and faces have no inside: look for one within reach.
        const isStanding = castle.level.nearest(at[0], -at[1], (hall.floor - 1) * 2 + 2.2, (hall.floor - 1) * 2 + 2.4, 0.35) !== undefined;
        if (piers.some((pier) => Math.hypot(pier.at[0] - at[0], pier.at[1] - at[1]) < 0.1)) expect(isStanding).toBe(true);
        if (isStanding) {
          standing++;
          continue;
        }
        clear++;
        // All the way up to the vault, whose lowest is in the top storey.
        const hit = see([at[0], at[1], (hall.floor - 1) * 2 + 1], [0.001, 0, 1])!;
        expect(hit.owner).toBe(hall.id);
        expect(hit.z).toBeGreaterThan((hall.floor + hall.floorsHigh - 2) * 2);
      }
      // A hall with too little over it for the plan to call it an arch has a pier too, if it is as broad: never more than one here.
      expect(standing).toBeLessThanOrEqual(Math.max(1, piers.length));
      expect(clear).toBeGreaterThan(3 * standing);
    }
  });
});

describe('an open stairwell', () => {
  let castle: Standing;
  standInHooks({ stairwells: 2, symmetry: 'mirror', descents: 1 }, 100, (made) => { castle = made; });

  it('is walked along every route to the top room', () => walkEveryRoute(castle));
  it('has no holes, and draws all that can be seen', () => lookRound(castle));

  it('is open down its middle from its floor to its vault, with a landing on each floor and rails at the edges', () => {
    expect(castle.plan.stairwells).toHaveLength(2);
    const see = looker(castle);
    for (const { cells, landings, from, to } of castle.plan.stairwells) {
      const centre = (id: string) => castle.dressed.storeys.cells.get(id)!.centre;
      const [x, y] = centre(cells[4]);
      const up = see([x + 0.02, y + 0.01, (from - 1) * 2 + 0.1], [0, 0, 1])!;
      expect(up.z).toBeGreaterThan(to * 2 - 0.5);
      landings.forEach((id, i) => {
        const [lx, ly] = centre(id);
        const base = (from + i - 1) * 2;
        expect(castle.level.surfaceBelow(lx, -ly, base + 0.5, base - 0.5)).toBeCloseTo(base, 3);
      });
      // From any landing, a walk straight at the middle ends at a rail.
      const [tx, ty] = centre(landings.at(-1)!);
      const toMiddle = [x - tx, y - ty] as const;
      const beside = cells.map(centre).filter(([cx, cy]) => Math.abs(Math.hypot(cx - tx, cy - ty) - 1.7071) < 0.01 && (cx - tx) * toMiddle[0] + (cy - ty) * toMiddle[1] > 0);
      expect(beside).toHaveLength(2);
      const railed = beside.filter(([cx, cy]) => isBlocked(castle, [tx + (cx - tx) * 0.46, ty + (cy - ty) * 0.46], to));
      // The other is where the last flight comes up.
      expect(railed).toHaveLength(1);
    }
  });
});
