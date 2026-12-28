import { describe, expect, it } from 'vitest';
import { FREE_PILLAR, GREAT_PILLAR, hasCompoundPillars, shaftAt, shaftReach, shaftsIn, WALL_PILLAR } from '../src/castle/compoundPier';
import { vaultHeights } from '../src/castle/measures';
import { pointKey } from '../src/castle/storeys';
import { isWideHall, shapeOfHall } from '../src/castle/vaultBays';
import type { Point } from '../src/grid/grid';
import { standInHooks } from './helpers/castleInHooks';
import { innerCorners, looker, walkEveryRoute, type Standing } from './helpers/grandChecks';

const DEGREE = Math.PI / 180;
const degrees = (angle: number) => Math.round(angle / DEGREE);

/** How far out from a place in plan stone reaches, at some height and some angle: a look in towards it from 0.6 out. */
function reachAt(see: ReturnType<typeof looker>, [x, y]: Point, z: number, angle: number): number {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const hit = see([x + c * 0.6, y + s * 0.6, z], [-c, -s, 0]);
  return hit ? 0.6 - hit.distance : 0;
}

describe('the shafts in one corner of a pillar', () => {
  it('are whole inside it, and halves along its sides', () => {
    // A corner from 45° round to 225°, against a straight wall: its first side at 45° and its last at 225°.
    const shafts = shaftsIn({ from: 45 * DEGREE, to: 225 * DEGREE }, [0, 45, 90, 135, 180, 225, 270, 315].map((d) => d * DEGREE), 1);
    expect(shafts.map(({ angle, part }) => [degrees(angle), part])).toEqual([[45, 'after'], [90, 'whole'], [135, 'whole'], [180, 'whole'], [225, 'before']]);
  });

  it('are all whole in a pillar that stands free', () => {
    const shafts = shaftsIn({ from: 0, to: 2 * Math.PI }, [0, 90, 180, 270].map((d) => d * DEGREE), 1.5);
    expect(shafts.map(({ angle, part, top }) => [degrees(angle), part, top])).toEqual([[0, 'whole', 1.5], [90, 'whole', 1.5], [180, 'whole', 1.5], [270, 'whole', 1.5]]);
  });
});

describe('the compound pillars of a grand room with plain vaults', () => {
  let castle: Standing;
  standInHooks({}, 2, (made) => { castle = made; });

  it('stand at its inner corners, a shaft under each rib to a cell’s middle and each arch between cells', () => {
    const hall = castle.plan.rooms.find(({ kind }) => kind === 'gateHall')!;
    expect(hasCompoundPillars(hall)).toBe(true);
    expect(isWideHall(castle.plan, hall)).toBe(false);
    const { storeys } = castle.dressed;
    const see = looker(castle);
    const corners = innerCorners(castle, hall.cells);
    expect(corners.length).toBeGreaterThan(0);
    const base = (hall.floor - 1) * 2;
    const { springing } = vaultHeights(hall.floorsHigh);
    // The abacus is under the feet of the ribs (#303): the deepest that start on an inner corner are the arches over its open edges, 0.12 deep.
    const top = base + (hall.floorsHigh - 1) * 2 + springing - 0.12;
    const reach = shaftReach(FREE_PILLAR) + FREE_PILLAR.shaft;
    for (const at of corners) {
      // The cells round it, and the ways to their middles and along their sides.
      const round = hall.cells.filter((id) => storeys.cells.get(id)!.cell.outline.some((p) => pointKey(p) === pointKey(at)));
      const ribs = round.map((id) => { const [x, y] = storeys.cells.get(id)!.centre; return Math.atan2(y - at[1], x - at[0]); });
      const edges = round.flatMap((id) => storeys.cells.get(id)!.sides.filter(({ from }) => pointKey(from) === pointKey(at)).map(({ to }) => Math.atan2(to[1] - at[1], to[0] - at[0])));
      expect(ribs.length).toBeGreaterThanOrEqual(3);
      for (const z of [base + 1, top - 0.3]) {
        // Out to the face of a shaft under each rib and each arch; the core between them is barely broader than the plain column was.
        for (const angle of [...ribs, ...edges]) expect(reachAt(see, at, z, angle)).toBeGreaterThan(reach - 0.01);
      }
      // Between a rib's shaft and an arch's, the core is all there is.
      const between = ribs.map((rib) => {
        const nearest = edges.reduce((best, edge) => (Math.abs(Math.sin((edge - rib) / 2)) < Math.abs(Math.sin((best - rib) / 2)) ? edge : best), edges[0]);
        return rib + Math.atan2(Math.sin(nearest - rib), Math.cos(nearest - rib)) / 2;
      });
      for (const angle of between) expect(reachAt(see, at, base + 1, angle)).toBeLessThan(reach - 0.012);
      // Each shaft's capital, its abacus out past the shaft, is right under the feet of the ribs.
      for (const angle of ribs) {
        expect(reachAt(see, at, top - 0.02, angle)).toBeGreaterThan(reach + 0.03);
        expect(reachAt(see, at, top - 0.25, angle)).toBeLessThan(reach + 0.005);
      }
    }
  });

  it('is walked along every route to the top room', () => walkEveryRoute(castle));
});

describe('the compound pillars of a wide vault', () => {
  let castle: Standing;
  standInHooks({ greatArches: 2, roomSizes: 'grand' }, 3, (made) => { castle = made; });

  it('stand under each place where its bays meet away from the walls, with a shaft under each of its eight arches and creases', () => {
    const { plan, storeys } = castle.dressed;
    const halls = plan.rooms.filter((room) => isWideHall(plan, room));
    // Its two grand halls, of 21 and 20 cells, and since grand rooms take whole stretches of the routes (#213) its own of 12 under them.
    expect(halls.map(({ cells }) => cells.length)).toEqual([21, 20, 12]);
    const { pillars } = castle.dressed['wide halls'];
    const see = looker(castle);
    let count = 0;
    for (const hall of halls) {
      const { piers, springing } = shapeOfHall(plan, storeys, hall);
      for (const at of piers) {
        const pillar = pillars.find((one) => one.room === hall.id && pointKey(one.at) === pointKey(at))!;
        expect(pillar).toBeDefined();
        // Its abacus is under the wide ribs' feet, 0.09 deep, and the springer on it rises to the springing (#303).
        expect(pillar.top).toBeCloseTo(springing - 0.09, 9);
        expect(pillar.springer).toBe(springing);
        expect(pillar.shafts.map(({ angle, part }) => [degrees(angle), part])).toEqual([0, 45, 90, 135, 180, 225, 270, 315].map((d) => [d, 'whole']));
        // In the stone: out to each shaft's face, and less between them.
        const z = pillar.foot + 1.2;
        for (const { angle } of pillar.shafts) expect(reachAt(see, at, z, angle)).toBeGreaterThan(shaftReach(GREAT_PILLAR) + GREAT_PILLAR.shaft - 0.01);
        for (const { angle } of pillar.shafts) expect(reachAt(see, at, z, angle + 22.5 * DEGREE)).toBeLessThan(shaftReach(GREAT_PILLAR) + GREAT_PILLAR.shaft - 0.02);
        count++;
      }
    }
    // One hall here is broad enough both ways for a pillar in its middle.
    expect(count).toBe(1);
    expect(pillars).toHaveLength(1);
  });

  it('carries a rib on each shaft: up its crease from each diagonal shaft, and along its arch from each other one', () => {
    const { pillars, responds, ribs } = castle.dressed['wide halls'];
    const starts = ribs.flatMap(({ line }) => [line[0], line.at(-1)!]);
    const at = ([x, y]: readonly number[]) => pointKey([x, y]);
    for (const pillar of pillars) {
      for (const { angle } of pillar.shafts) {
        const foot = shaftAt(pillar.at, GREAT_PILLAR, angle);
        const meeting = starts.filter((p) => at(p) === pointKey(foot));
        expect(meeting).toHaveLength(1);
        // Its underside starts on the abacus.
        expect(meeting[0][2] - 0.09).toBeCloseTo(pillar.top, 6);
        const rib = ribs.find(({ line }) => at(line[0]) === pointKey(foot) || at(line.at(-1)!) === pointKey(foot))!;
        expect(rib.kind).toBe(degrees(angle) % 90 === 0 ? 'crease' : 'arch');
      }
    }
    // Against the walls, the creases that come down to a pillar there start at its shafts.
    let fromWalls = 0;
    for (const { at: place } of responds) {
      for (const angle of [0, 90, 180, 270].map((d) => d * DEGREE)) {
        const foot = shaftAt(place, WALL_PILLAR, angle);
        fromWalls += starts.filter((p) => at(p) === pointKey(foot)).length;
      }
    }
    expect(responds.length).toBeGreaterThan(8);
    expect(fromWalls).toBeGreaterThan(responds.length);
    // Every rib hangs under the vault and rises from its foot.
    for (const { line, kind } of ribs) {
      if (kind === 'crease') expect(line.at(-1)![2]).toBeGreaterThan(line[0][2] + 0.5);
    }
  });

  it('is walked along every route to the top room', () => walkEveryRoute(castle));
});
